import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/auth/auth.service';
import { ProjectsApiService } from '../../services/projects-api.service';
import { IProjectMember, IProjectMemberCandidate } from '@flowdesk/shared';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProjectMembersComponent } from './project-members.component';

describe('ProjectMembersComponent autocomplete', () => {
  const projectsApi = {
    findProjectMembers: vi.fn(),
    searchMemberCandidates: vi.fn(),
    addMemberByUserId: vi.fn(),
    removeMemberFromProject: vi.fn(),
  };
  let fixture: ReturnType<typeof TestBed.createComponent<ProjectMembersComponent>>;
  let component: ProjectMembersComponent;

  const candidate = (userId: number): IProjectMemberCandidate => ({
    userId,
    name: `Member ${userId}`,
    email: `member${userId}@example.com`,
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    projectsApi.findProjectMembers.mockResolvedValue([]);
    projectsApi.searchMemberCandidates.mockReturnValue(of([]));
    projectsApi.addMemberByUserId.mockResolvedValue({
      ...candidate(22),
      username: 'member22',
      isOwner: false,
    });

    await TestBed.configureTestingModule({
      imports: [ProjectMembersComponent],
      providers: [
        { provide: ProjectsApiService, useValue: projectsApi },
        { provide: AuthService, useValue: { currentUser: () => ({ userId: 1 }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectMembersComponent);
    fixture.componentRef.setInput('projectId', 4);
    fixture.componentRef.setInput('canManage', true);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  async function search(value: string): Promise<void> {
    component.form.controls.search.setValue(value);
    await new Promise((resolve) => setTimeout(resolve, 330));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('waits for two characters and shows no-results feedback', async () => {
    await search('a');
    expect(projectsApi.searchMemberCandidates).not.toHaveBeenCalled();

    await search('zz');
    expect(projectsApi.searchMemberCandidates).toHaveBeenCalledWith(4, 'zz');
    expect(component.searchCandidates()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No users found');
  });

  it('shows one and many candidates while omitting existing members', async () => {
    const existingMember: IProjectMember = {
      ...candidate(9),
      username: 'member9',
      isOwner: false,
    };
    component.members.set([existingMember]);
    projectsApi.searchMemberCandidates.mockReturnValueOnce(of([candidate(9), candidate(10)]));
    await search('on');
    expect(component.searchCandidates()).toEqual([candidate(10)]);

    projectsApi.searchMemberCandidates.mockReturnValueOnce(
      of(Array.from({ length: 10 }, (_, index) => candidate(index + 20))),
    );
    await search('many');
    expect(component.searchCandidates()).toHaveLength(10);
  });

  it('cancels a stale search when newer input reaches switchMap', async () => {
    const staleResponse = new Subject<IProjectMemberCandidate[]>();
    const latestResponse = new Subject<IProjectMemberCandidate[]>();
    projectsApi.searchMemberCandidates.mockImplementation((_projectId: number, query: string) =>
      query === 'ad' ? staleResponse : latestResponse,
    );

    await search('ad');
    expect(staleResponse.observers).toHaveLength(1);

    await search('ada');
    expect(staleResponse.observers).toHaveLength(0);
    staleResponse.next([candidate(30)]);
    latestResponse.next([candidate(31)]);
    expect(component.searchCandidates()).toEqual([candidate(31)]);
  });

  it('clears results and closes the popover when the query is cleared', async () => {
    projectsApi.searchMemberCandidates.mockReturnValueOnce(of([candidate(12)]));
    await search('12');
    expect(component.searchCandidates()).toHaveLength(1);

    await search('');
    expect(component.searchCandidates()).toEqual([]);
    expect(component.isSearchOpen()).toBe(false);
  });

  it('shows an API error and submits the selected userId', async () => {
    projectsApi.searchMemberCandidates.mockReturnValueOnce(
      throwError(() => new Error('Search unavailable')),
    );
    await search('bad');
    expect(component.searchError()).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain(component.searchError());

    component.selectCandidate(candidate(22));
    await component.onAddMember();
    expect(projectsApi.addMemberByUserId).toHaveBeenCalledWith(4, 22);
    expect(component.selectedCandidate()).toBeNull();
  });
});
