import { CommonModule } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IIssueDetail, IssueStatus } from '@flowdesk/shared';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { getAvatarColorIndex, getInitials } from '../../../../shared/utils/get-initials';
import { AssigneeOption } from '../../interface/issues-table.interface';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';
import {
  AppIconName,
  ISSUE_PRIORITY_ICONS,
  ISSUE_STATUS_ICONS,
} from '../../../../shared/icons/app-icons';

type IssueSortField = 'key' | 'title' | 'status' | 'priority' | 'assignee' | 'dueDate';

@Component({
  selector: 'app-issues-table',
  imports: [CommonModule, RouterModule, BadgeComponent, IconComponent, AnchorTagComponent],
  templateUrl: './issues-table.component.html',
  styleUrl: './issues-table.component.scss',
})
export class IssuesTableComponent {
  readonly ISSUE_PRIORITY_ICONS = ISSUE_PRIORITY_ICONS;
  readonly ISSUE_STATUS_ICONS = ISSUE_STATUS_ICONS;
  issues = input.required<IIssueDetail[]>();
  searchText = signal('');
  statusFilter = signal<IssueStatus | 'all'>('all');
  priorityFilter = signal<IIssueDetail['priority'] | 'all'>('all');
  statusFilterIcon = computed(() => {
    const status = this.statusFilter();
    return status === 'all' ? null : ISSUE_STATUS_ICONS[status];
  });
  priorityFilterIcon = computed(() => {
    const priority = this.priorityFilter();
    return priority === 'all' ? null : ISSUE_PRIORITY_ICONS[priority];
  });
  assigneeFilter = signal('all');
  sortField = signal<IssueSortField>('key');
  sortDirection = signal<'asc' | 'desc'>('asc');
  readonly getInitials = getInitials;
  readonly getAvatarColorIndex = getAvatarColorIndex;

  assigneeOptions = computed(() => {
    const assignees = new Map<number, string>();
    let hasUnassigned = false;
    for (const issue of this.issues()) {
      if (issue.assigneeId === null) hasUnassigned = true;
      else if (issue.assigneeName) assignees.set(issue.assigneeId, issue.assigneeName);
    }
    const options: AssigneeOption[] = [...assignees].map(([id, name]) => ({
      id,
      name,
    }));
    options.sort((left, right) => left.name.localeCompare(right.name));
    if (hasUnassigned) options.unshift({ id: null, name: 'Unassigned' });
    return options;
  });

  filteredIssues = computed(() => {
    const query = this.searchText().trim().toLocaleLowerCase();
    const status = this.statusFilter();
    const priority = this.priorityFilter();
    const assignee = this.assigneeFilter();
    const field = this.sortField();
    const direction = this.sortDirection();

    return this.issues()
      .filter((issue) => {
        const matchesSearch = !query || issue.title.toLocaleLowerCase().includes(query);
        const matchesStatus = status === 'all' || issue.status === status;
        const matchesPriority = priority === 'all' || issue.priority === priority;
        const matchesAssignee =
          assignee === 'all' ||
          (assignee === 'unassigned'
            ? issue.assigneeId === null
            : issue.assigneeId === Number(assignee));
        return matchesSearch && matchesStatus && matchesPriority && matchesAssignee;
      })
      .sort((left, right) => this.compareIssues(left, right, field, direction));
  });

  onSearch(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  onStatusChange(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as IssueStatus | 'all');
  }

  onPriorityChange(event: Event): void {
    this.priorityFilter.set(
      (event.target as HTMLSelectElement).value as IIssueDetail['priority'] | 'all',
    );
  }

  onAssigneeChange(event: Event): void {
    this.assigneeFilter.set((event.target as HTMLSelectElement).value);
  }

  sortBy(field: IssueSortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update((direction) => (direction === 'asc' ? 'desc' : 'asc'));
      return;
    }
    this.sortField.set(field);
    this.sortDirection.set('asc');
  }

  sortIndicator(field: IssueSortField): AppIconName {
    if (this.sortField() !== field) return 'sort';
    return this.sortDirection() === 'asc' ? 'sortAscending' : 'sortDescending';
  }

  sortAriaValue(field: IssueSortField): 'ascending' | 'descending' | 'none' {
    if (this.sortField() !== field) return 'none';
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  private compareIssues(
    left: IIssueDetail,
    right: IIssueDetail,
    field: IssueSortField,
    direction: 'asc' | 'desc',
  ): number {
    if (field === 'dueDate' && (!left.dueDate || !right.dueDate)) {
      if (!left.dueDate && !right.dueDate) return 0;
      return left.dueDate ? -1 : 1;
    }

    const statusOrder: IssueStatus[] = ['todo', 'in-progress', 'qa', 'done'];
    const priorityOrder: IIssueDetail['priority'][] = ['low', 'medium', 'high', 'urgent'];
    let comparison = 0;
    switch (field) {
      case 'key':
        comparison = left.key.localeCompare(right.key, undefined, { numeric: true });
        break;
      case 'title':
        comparison = left.title.localeCompare(right.title);
        break;
      case 'status':
        comparison = statusOrder.indexOf(left.status) - statusOrder.indexOf(right.status);
        break;
      case 'priority':
        comparison = priorityOrder.indexOf(left.priority) - priorityOrder.indexOf(right.priority);
        break;
      case 'assignee':
        comparison = (left.assigneeName ?? 'Unassigned').localeCompare(
          right.assigneeName ?? 'Unassigned',
        );
        break;
      case 'dueDate':
        comparison = (left.dueDate ?? '').localeCompare(right.dueDate ?? '');
        break;
    }
    return direction === 'asc' ? comparison : -comparison;
  }
}
