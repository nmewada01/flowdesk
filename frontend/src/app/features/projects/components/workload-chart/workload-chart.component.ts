import { Component, computed, input } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { IIssueDetail } from '@flowdesk/shared';
import { NgxEchartsDirective } from 'ngx-echarts';

@Component({
  selector: 'app-workload-chart',
  imports: [NgxEchartsDirective],
  templateUrl: './workload-chart.component.html',
  styleUrl: './workload-chart.component.scss',
})
export class WorkloadChartComponent {
  issues = input.required<IIssueDetail[]>();
  workloadMembers = computed(() => {
    const workload = new Map<string, { name: string; count: number }>();
    for (const issue of this.issues()) {
      if (issue.status === 'done' || !issue.assigneeId || !issue.assigneeName) continue;
      const member = workload.get(String(issue.assigneeId)) ?? {
        name: issue.assigneeName,
        count: 0,
      };
      member.count += 1;
      workload.set(String(issue.assigneeId), member);
    }
    return [...workload.values()].sort(
      (left, right) => right.count - left.count || left.name.localeCompare(right.name),
    );
  });
  chartHeight = computed(() => Math.max(220, this.workloadMembers().length * 38 + 36));

  workloadOptions = computed<EChartsOption>(() => {
    const members = this.workloadMembers();
    return {
      color: ['#398f78'],
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 16, right: 28, top: 12, bottom: 12, containLabel: true },
      xAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: '#edf0f3' } } },
      yAxis: { type: 'category', inverse: true, data: members.map((member) => member.name) },
      series: [
        {
          type: 'bar',
          data: members.map((member) => member.count),
          barMaxWidth: 24,
          label: { show: true, position: 'right' },
          itemStyle: { borderRadius: [0, 3, 3, 0] },
        },
      ],
    };
  });
}
