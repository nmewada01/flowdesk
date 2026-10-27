import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { IIssueDetail } from '@flowdesk/shared';
import { NgxEchartsDirective } from 'ngx-echarts';
import { ThemeService } from '../../../../core/services/theme.service';
import {
  readThemeColor,
  TEAM_WORKLOAD_COLOR_TOKENS,
} from '../../../../shared/utils/chart-colors';

@Component({
  selector: 'app-workload-chart',
  imports: [NgxEchartsDirective],
  templateUrl: './workload-chart.component.html',
  styleUrl: './workload-chart.component.scss',
})
export class WorkloadChartComponent {
  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);

  issues = input.required<IIssueDetail[]>();
  workloadMembers = computed(() => {
    this.theme.isDarkMode();
    const workload = new Map<string, { id: string; name: string; count: number }>();
    for (const issue of this.issues()) {
      if (issue.status === 'done' || !issue.assigneeId || !issue.assigneeName) continue;
      const id = String(issue.assigneeId);
      const member = workload.get(id) ?? {
        id,
        name: issue.assigneeName,
        count: 0,
      };
      member.count += 1;
      workload.set(id, member);
    }
    const colorRanks = new Map(
      [...workload.keys()]
        .sort((left, right) => left.localeCompare(right))
        .map((id, index) => [id, index]),
    );
    return [...workload.values()]
      .map((member) => {
        return {
          ...member,
          color: readThemeColor(
            this.document,
            TEAM_WORKLOAD_COLOR_TOKENS[
              (colorRanks.get(member.id) ?? 0) % TEAM_WORKLOAD_COLOR_TOKENS.length
            ],
          ),
        };
      })
      .sort(
        (left, right) => right.count - left.count || left.name.localeCompare(right.name),
      );
  });
  chartHeight = computed(() => Math.max(220, this.workloadMembers().length * 38 + 36));

  workloadOptions = computed<EChartsOption>(() => {
    this.theme.isDarkMode();
    const members = this.workloadMembers();
    const textColor = readThemeColor(this.document, '--fd-text-muted');
    const borderColor = readThemeColor(this.document, '--fd-border');
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: readThemeColor(this.document, '--fd-surface'),
        borderColor,
        textStyle: { color: readThemeColor(this.document, '--fd-text') },
      },
      grid: { left: 16, right: 28, top: 12, bottom: 12, containLabel: true },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: textColor },
        axisLine: { lineStyle: { color: borderColor } },
        splitLine: { lineStyle: { color: readThemeColor(this.document, '--fd-surface-muted') } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: members.map((member) => member.name),
        axisLabel: { color: textColor },
      },
      series: [
        {
          type: 'bar',
          data: members.map((member) => ({
            value: member.count,
            itemStyle: { color: member.color },
          })),
          barMaxWidth: 24,
          label: {
            show: true,
            position: 'right',
            color: readThemeColor(this.document, '--fd-text'),
          },
          itemStyle: { borderRadius: [0, 3, 3, 0] },
        },
      ],
    };
  });
}
