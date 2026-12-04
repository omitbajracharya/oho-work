import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  Input,
  NgZone,
  inject
} from '@angular/core';

@Directive({
  selector: '[appTwitterSticky]',
  standalone: true
})
export class TwitterStickyDirective implements AfterViewInit {
  private readonly elRef = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  @Input() stickyTopOffset = 74;
  @Input() stickyBottomOffset = 16;
  @Input() stickyMinWidth = 992;

  ngAfterViewInit(): void {
    const el = this.elRef.nativeElement;
    let lastScrollY = window.scrollY;
    let currentTop = this.stickyTopOffset;
    let ticking = false;

    const recalculate = (delta = 0): void => {
      if (window.innerWidth < this.stickyMinWidth) {
        el.style.position = '';
        el.style.top = '';
        currentTop = this.stickyTopOffset;
        return;
      }

      const viewportHeight = window.innerHeight;
      const railHeight = el.offsetHeight;
      const maxTop = this.stickyTopOffset;
      const minTop = viewportHeight - railHeight - this.stickyBottomOffset;

      el.style.position = 'sticky';

      if (minTop >= maxTop) {
        currentTop = maxTop;
        el.style.top = `${maxTop}px`;
        return;
      }

      currentTop = Math.min(maxTop, Math.max(minTop, currentTop - delta));
      el.style.top = `${currentTop}px`;
    };

    this.ngZone.runOutsideAngular(() => {
      const onScroll = (): void => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const scrollY = window.scrollY;
          const delta = scrollY - lastScrollY;
          lastScrollY = scrollY;
          recalculate(delta);
          ticking = false;
        });
      };

      const onResize = (): void => {
        lastScrollY = window.scrollY;
        recalculate(0);
      };

      const resizeObserver = new ResizeObserver(() => recalculate(0));
      resizeObserver.observe(el);

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });

      recalculate(0);

      this.destroyRef.onDestroy(() => {
        resizeObserver.disconnect();
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
      });
    });
  }
}
