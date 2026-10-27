import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { IFeatureSetting, SettingCategory } from '@flowdesk/shared';
import { RouterLink } from '@angular/router';
import { SettingsApiService } from '../../services/settings-api.service';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';

const CATEGORY_LABELS: Record<SettingCategory, string> = {
  project: 'Projects',
  issue: 'Issues',
  assignment: 'Assignment',
  comment: 'Comments',
};

const AI_FEATURE_CATEGORIES: SettingCategory[] = ['issue'];

type ToggleField = 'emailEnabled' | 'activityEnabled' | 'aiEnabled';

@Component({
  selector: 'app-admin-settings',
  imports: [RouterLink, IconComponent, AnchorTagComponent],
  templateUrl: './admin-settings.component.html',
  styleUrl: './admin-settings.component.scss',
})
export class AdminSettingsComponent implements OnInit {
  private readonly settingsApi = inject(SettingsApiService);

  categories: SettingCategory[] = ['project', 'issue', 'assignment', 'comment'];
  categoryLabels = CATEGORY_LABELS;
  settings = signal<IFeatureSetting[]>([]);
  selectedCategory = signal<SettingCategory>('project');
  isLoading = signal(true);
  isSaving = signal(false);

  selectedSetting = computed(
    () => this.settings().find((s) => s.category === this.selectedCategory()) ?? null,
  );

  ngOnInit(): void {
    void this.loadSettings();
  }

  hasAiFeature(category: SettingCategory): boolean {
    return AI_FEATURE_CATEGORIES.includes(category);
  }

  private async loadSettings(): Promise<void> {
    this.settings.set(await this.settingsApi.findAllSettings());
    this.isLoading.set(false);
  }

  selectCategory(category: SettingCategory): void {
    this.selectedCategory.set(category);
  }

  onToggleChange(event: Event, field: ToggleField): Promise<void> {
    if (event.target instanceof HTMLInputElement) {
      return this.onToggle(field, event.target.checked);
    }
    return Promise.resolve();
  }

  async onToggle(field: ToggleField, value: boolean): Promise<void> {
    const current = this.selectedSetting();
    if (!current) return;
    this.isSaving.set(true);
    const updated = await this.settingsApi.updateSettingForCategory(current.category, {
      [field]: value,
    });
    this.settings.update((list) =>
      list.map((s) => (s.category === updated.category ? updated : s)),
    );
    this.isSaving.set(false);
  }
}
