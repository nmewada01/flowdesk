import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { IIssueDraft } from '@flowdesk/shared';
import { ProjectModel } from '../projects/models/project.model';
import { ProjectsService } from '../projects/projects.service';
import { SettingsService } from '../settings/settings.service';
import { AiUsageService } from './ai-usage.service';
import { aiConfig } from './config/ai.config';
import { GeminiLlmClient } from './llm/gemini-llm.client';
import { LlmTimeoutError } from './llm/llm-client';
import { AiService } from './ai.service';
import { buildIssueDraftPrompt } from './prompts/issue-draft.prompt';

jest.mock('./config/ai.config', () => ({
  aiConfig: {
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-3.8-flash',
    timeoutMs: 100,
    maxOutputTokens: 500,
    retryBackoffMs: 10,
    thinkingLevel: 'LOW',
    timingLogEnabled: false,
    dailyLimitPerUser: 30,
  },
  isAiConfigured: () => true,
}));
jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));
jest.mock('../projects/projects.service', () => ({
  ProjectsService: class ProjectsService {},
}));

const validDraft: IIssueDraft = {
  title: 'Login redirects after sign out',
  description: 'Problem: login redirects to the dashboard after sign out.',
  priority: 'medium',
  priorityReason: 'The note describes a functional issue.',
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('AiService', () => {
  let service: AiService;
  let projectModel: { findByPk: jest.Mock };
  let projectsService: { assertMembership: jest.Mock };
  let settingsService: { isAiEnabledForCategory: jest.Mock };
  let aiUsageService: {
    countUsageInLastDay: jest.Mock;
    recordUsage: jest.Mock;
  };
  let llmClient: { complete: jest.Mock };

  beforeEach(() => {
    aiConfig.apiKey = 'unit-test-only';
    aiConfig.model = 'gemini-3.8-flash';
    aiConfig.timeoutMs = 100;
    aiConfig.maxOutputTokens = 500;
    aiConfig.retryBackoffMs = 10;
    aiConfig.thinkingLevel = 'LOW';
    aiConfig.timingLogEnabled = false;
    aiConfig.dailyLimitPerUser = 30;

    projectModel = {
      findByPk: jest.fn().mockResolvedValue({ name: 'Sample project' }),
    };
    projectsService = {
      assertMembership: jest.fn().mockResolvedValue(undefined),
    };
    settingsService = {
      isAiEnabledForCategory: jest.fn().mockResolvedValue(true),
    };
    aiUsageService = {
      countUsageInLastDay: jest.fn().mockResolvedValue(0),
      recordUsage: jest.fn().mockResolvedValue(undefined),
    };
    llmClient = {
      complete: jest.fn().mockResolvedValue({
        text: JSON.stringify(validDraft),
        inputTokens: 20,
        outputTokens: 25,
        thinkingTokens: 0,
        httpStatus: HttpStatus.OK,
        retryAttempts: 0,
      }),
    };

    service = new AiService(
      projectModel as unknown as typeof ProjectModel,
      projectsService as unknown as ProjectsService,
      settingsService as unknown as SettingsService,
      aiUsageService as unknown as AiUsageService,
      llmClient,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('returns a friendly 503 when the LLM never resolves by the deadline', async () => {
    jest.useFakeTimers();
    llmClient.complete.mockReturnValue(new Promise(() => undefined));

    const startedAt = Date.now();
    const result = service.createIssueDraft(
      7,
      11,
      'Sign out sends the user to the dashboard instead of login.',
    );
    await jest.advanceTimersByTimeAsync(100);

    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    if (error instanceof ServiceUnavailableException) {
      expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
      expect(error.message).toContain('timed out');
    }
    expect(Date.now() - startedAt).toBe(100);
    expect(llmClient.complete).toHaveBeenCalledTimes(1);
    await jest.runOnlyPendingTimersAsync();
  });

  it('limits retries and aborts a retry within the provider deadline', async () => {
    jest.useFakeTimers();
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockImplementationOnce(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_, reject) => {
            const rejectAborted = () => reject(new Error('request aborted'));
            if (init?.signal?.aborted) {
              rejectAborted();
              return;
            }
            init?.signal?.addEventListener('abort', rejectAborted, {
              once: true,
            });
          }),
      );

    const startedAt = Date.now();
    const request = new GeminiLlmClient().complete('system', 'user', {
      timeoutMs: 50,
      retryBackoffMs: 10,
      retryLimit: 9,
    });
    const rejectedRequest = expect(request).rejects.toThrow();
    await jest.advanceTimersByTimeAsync(50);
    await rejectedRequest;
    expect(Date.now() - startedAt).toBe(50);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('enforces the provider deadline when fetch does not settle after abort', async () => {
    jest.useFakeTimers();
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => new Promise<Response>(() => undefined));

    const startedAt = Date.now();
    const request = new GeminiLlmClient().complete('system', 'user', {
      timeoutMs: 50,
      retryLimit: 0,
    });
    const rejectedRequest =
      expect(request).rejects.toBeInstanceOf(LlmTimeoutError);
    await jest.advanceTimersByTimeAsync(50);
    await rejectedRequest;

    expect(Date.now() - startedAt).toBe(50);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });

  it('does not fail the response when usage logging fails', async () => {
    aiUsageService.recordUsage.mockRejectedValue(
      new Error('database unavailable'),
    );

    await expect(
      service.createIssueDraft(
        7,
        11,
        'Sign out sends the user to the dashboard instead of login.',
      ),
    ).resolves.toEqual(validDraft);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(aiUsageService.recordUsage).toHaveBeenCalledTimes(1);
  });

  it('starts the admin switch, usage count, and membership checks in parallel', async () => {
    const adminCheck = createDeferred<boolean>();
    const usageCheck = createDeferred<number>();
    const membershipCheck = createDeferred<void>();
    settingsService.isAiEnabledForCategory.mockReturnValue(adminCheck.promise);
    aiUsageService.countUsageInLastDay.mockReturnValue(usageCheck.promise);
    projectsService.assertMembership.mockReturnValue(membershipCheck.promise);

    const result = service.createIssueDraft(
      7,
      11,
      'Sign out sends the user to the dashboard instead of login.',
    );
    await Promise.resolve();

    expect(settingsService.isAiEnabledForCategory).toHaveBeenCalledTimes(1);
    expect(aiUsageService.countUsageInLastDay).toHaveBeenCalledTimes(1);
    expect(projectsService.assertMembership).toHaveBeenCalledTimes(1);

    adminCheck.resolve(true);
    usageCheck.resolve(0);
    membershipCheck.resolve();
    await expect(result).resolves.toEqual(validDraft);
  });

  it('keeps the generated prompt within the issue-drafting length budget', () => {
    const note = 'A'.repeat(1000);
    const prompt = buildIssueDraftPrompt(note, 'Sample project');

    expect(prompt.systemPrompt.length).toBeLessThan(500);
    expect(prompt.userMessage.length).toBeLessThanOrEqual(note.length + 100);
  });
});
