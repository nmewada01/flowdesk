import { Directive, ElementRef, inject, OnDestroy, OnInit } from '@angular/core';

@Directive({
  selector: '[appOverflowTooltip]',
  standalone: true,
})
export class OverflowTooltipDirective implements OnInit, OnDestroy {
  private readonly element: HTMLElement = inject(ElementRef).nativeElement as HTMLElement;
  private readonly originalTitles = new Map<HTMLElement, string | null>();
  private observer: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private frame = 0;

  ngOnInit(): void {
    this.observer = new MutationObserver(() => this.scheduleScan());
    this.observer.observe(this.element, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    this.resizeObserver = new ResizeObserver(() => this.scheduleScan());
    this.resizeObserver.observe(this.element);
    window.addEventListener('resize', this.scheduleScan);
    this.scan();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.scheduleScan);
    cancelAnimationFrame(this.frame);
    for (const [element, title] of this.originalTitles) {
      if (title === null) element.removeAttribute('title');
      else element.setAttribute('title', title);
    }
  }

  private readonly scheduleScan = (): void => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.scan());
  };

  private scan(): void {
    const elements = [this.element, ...this.element.querySelectorAll<HTMLElement>('*')];
    const currentElements = new Set(elements);
    for (const element of elements) {
      this.updateTitle(element);
    }
    for (const element of this.originalTitles.keys()) {
      if (!currentElements.has(element)) this.originalTitles.delete(element);
    }
  }

  private updateTitle(element: HTMLElement): void {
    const text = element.innerText?.trim() || '';
    if (!text) return;
    const style = window.getComputedStyle(element);
    const hasLineClamp = Number.parseInt(style.webkitLineClamp, 10) > 0;
    const clipsText =
      style.textOverflow === 'ellipsis' ||
      style.overflowX === 'hidden' ||
      style.overflowX === 'clip' ||
      style.overflowY === 'hidden' ||
      style.overflowY === 'clip' ||
      hasLineClamp;
    const isOverflowing =
      element.scrollWidth > element.clientWidth + 1 ||
      element.scrollHeight > element.clientHeight + 1;
    if (clipsText && isOverflowing) {
      if (!this.originalTitles.has(element)) {
        this.originalTitles.set(element, element.getAttribute('title'));
      }
      element.setAttribute('title', text);
    } else if (this.originalTitles.has(element)) {
      const originalTitle = this.originalTitles.get(element);
      if (originalTitle === null) element.removeAttribute('title');
      else if (originalTitle !== undefined) element.setAttribute('title', originalTitle);
      this.originalTitles.delete(element);
    }
  }
}
