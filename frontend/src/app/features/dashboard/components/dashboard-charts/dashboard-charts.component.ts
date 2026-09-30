import { Component, computed, input } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { IDashboardStats, IIssueActivityTrendPoint } from '@flowdesk/shared';
import { NgxEchartsDirective } from 'ngx-echarts';
import { CardComponent } from '../../../../shared/atoms/card/card.component';

const STATUS_COLORS = ['#8492a6', '#3487cc', '#d99a36', '#39a17b'];

@Component({
  selector: 'app-dashboard-charts',
  imports: [NgxEchartsDirective, CardComponent],
  templateUrl: './dashboard-charts.component.html',
  styleUrl: './dashboard-charts.component.scss',
})
export class DashboardChartsComponent {
  stats = input.required<IDashboardStats>();
  activityTrend = input.required<IIssueActivityTrendPoint[]>();
  projectId = input<number | null>(null);

  statusTotal = computed(() => {
    const stats = this.stats();
    return stats.openIssues + stats.completedIssues;
  });

  statusOptions = computed<EChartsOption>(() => {
    const stats = this.stats();
    const todo = Math.max(0, stats.openIssues - stats.inProgressIssues - stats.inQaIssues);
    return {
      color: STATUS_COLORS,
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, left: 'center', itemWidth: 10, itemHeight: 10 },
      series: [
        {
          type: 'pie',
          radius: ['58%', '78%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          label: { show: true, formatter: '{d}%', color: '#fff', fontSize: 11 },
          data: [
            { name: 'Todo', value: todo },
            { name: 'In Progress', value: stats.inProgressIssues },
            { name: 'QA', value: stats.inQaIssues },
            { name: 'Done', value: stats.completedIssues },
          ],
        },
      ],
    };
  });

  activityOptions = computed<EChartsOption>(() => {
    const days = Array.from({ length: 14 }, (_, index) => {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - (13 - index));
      return date.toISOString().slice(0, 10);
    });
    const created = new Array<number>(14).fill(0);
    const completed = new Array<number>(14).fill(0);

    for (const point of this.activityTrend()) {
      if (this.projectId() !== null && point.projectId !== this.projectId()) continue;
      const index = days.indexOf(point.date);
      if (index < 0) continue;
      created[index] += point.created;
      completed[index] += point.completed;
    }

    return {
      color: ['#3189b7', '#dc8654'],
      tooltip: { trigger: 'axis' },
      legend: { top: 0, right: 8 },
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
        axisLine: { lineStyle: { color: '#d6dce3' } },
      },
      yAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: '#edf0f3' } } },
      series: [
        { name: 'Issues Created', type: 'line', smooth: true, data: created, showSymbol: false },
        {
          name: 'Issues Completed',
          type: 'line',
          smooth: true,
          data: completed,
          showSymbol: false,
        },
      ],
    };
  });
}
