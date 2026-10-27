import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { IDashboardStats, IIssueActivityTrendPoint, IssueStatus } from '@flowdesk/shared';
import { NgxEchartsDirective } from 'ngx-echarts';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { ThemeService } from '../../../../core/services/theme.service';
import type { ThemeColorToken } from '../../../../shared/utils/chart-colors';
import {
  ISSUE_STATUS_COLOR_TOKENS,
  readThemeColor,
} from '../../../../shared/utils/chart-colors';

@Component({
  selector: 'app-dashboard-charts',
  imports: [NgxEchartsDirective, CardComponent],
  templateUrl: './dashboard-charts.component.html',
  styleUrl: './dashboard-charts.component.scss',
})
export class DashboardChartsComponent {
  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);

  stats = input.required<IDashboardStats>();
  activityTrend = input.required<IIssueActivityTrendPoint[]>();
  projectId = input<number | null>(null);

  statusSlices = computed(() => {
    const stats = this.stats();
    const open = Math.max(0, stats.openIssues);
    const inProgress = Math.max(0, stats.inProgressIssues);
    const qa = Math.max(0, stats.inQaIssues);
    const counts: { status: IssueStatus; name: string; value: number }[] = [
      { status: 'todo', name: 'To Do', value: Math.max(0, open - inProgress - qa) },
      { status: 'in-progress', name: 'In Progress', value: inProgress },
      { status: 'qa', name: 'QA', value: qa },
      { status: 'done', name: 'Done', value: Math.max(0, stats.completedIssues) },
    ];
    return counts.filter((slice) => slice.value > 0);
  });

  statusTotal = computed(() => this.statusSlices().reduce((total, slice) => total + slice.value, 0));

  private activityData = computed(() => {
    this.theme.isDarkMode();
    const days = this.recentDays();
    const created = new Array<number>(days.length).fill(0);
    const completed = new Array<number>(days.length).fill(0);

    for (const point of this.activityTrend()) {
      if (this.projectId() !== null && point.projectId !== this.projectId()) continue;
      const index = days.indexOf(point.date);
      if (index < 0) continue;
      created[index] += Math.max(0, point.created);
      completed[index] += Math.max(0, point.completed);
    }

    return [
      {
        name: 'Issues Created',
        color: this.getThemeColor('--fd-primary'),
        data: created,
      },
      {
        name: 'Issues Completed',
        color: this.getThemeColor(ISSUE_STATUS_COLOR_TOKENS.done),
        data: completed,
      },
    ];
  });

  activitySeries = computed(() =>
    this.activityData().filter((series) => series.data.some((value) => value > 0)),
  );

  statusOptions = computed<EChartsOption>(() => {
    this.theme.isDarkMode();
    const slices = this.statusSlices();
    return {
      color: slices.map((slice) => this.statusColor(slice.status)),
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
        backgroundColor: this.getThemeColor('--fd-surface'),
        borderColor: this.getThemeColor('--fd-border'),
        textStyle: { color: this.getThemeColor('--fd-text') },
      },
      legend: {
        bottom: 0,
        left: 'center',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: this.getThemeColor('--fd-text-muted') },
        data: slices.map((slice) => slice.name),
      },
      series: [
        {
          type: 'pie',
          radius: ['58%', '78%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          label: { show: false },
          data: slices.map(({ name, value }) => ({ name, value })),
        },
      ],
    };
  });

  activityOptions = computed<EChartsOption>(() => {
    this.theme.isDarkMode();
    const days = this.recentDays();
    const series = this.activityData();
    const visibleSeries = this.activitySeries();
    const textColor = this.getThemeColor('--fd-text-muted');
    const borderColor = this.getThemeColor('--fd-border');
    return {
      color: series.map((item) => item.color),
      tooltip: {
        trigger: 'axis',
        backgroundColor: this.getThemeColor('--fd-surface'),
        borderColor,
        textStyle: { color: this.getThemeColor('--fd-text') },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: textColor },
        data: visibleSeries.map(({ name }) => name),
      },
      grid: { left: 36, right: 16, top: 42, bottom: 30 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: days.map((date) =>
          new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }),
        ),
        axisLabel: { color: textColor },
        axisLine: { lineStyle: { color: borderColor } },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: this.getThemeColor('--fd-surface-muted') } },
      },
      series: series.map(({ name, data }) => ({
        name,
        type: 'line',
        smooth: true,
        data,
        showSymbol: false,
      })),
    };
  });

  private statusColor(status: IssueStatus): string {
    return this.getThemeColor(ISSUE_STATUS_COLOR_TOKENS[status]);
  }

  private getThemeColor(token: ThemeColorToken): string {
    return readThemeColor(this.document, token);
  }

  private recentDays(): string[] {
    return Array.from({ length: 14 }, (_, index) => {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - (13 - index));
      return date.toISOString().slice(0, 10);
    });
  }
}
