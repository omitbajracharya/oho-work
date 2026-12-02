import { Pipe, PipeTransform } from '@angular/core';
import { TaskPriority } from '../../core/models/api.models';

@Pipe({
  name: 'priorityBadge',
  standalone: true,
  pure: true
})
export class PriorityBadgePipe implements PipeTransform {
  transform(priority: TaskPriority, mode: 'badge' | 'border' = 'badge'): string {
    if (mode === 'border') {
      switch (priority) {
        case 'urgent':
          return 'border-danger';
        case 'high':
          return 'border-warning';
        case 'medium':
          return 'border-info';
        default:
          return 'border-secondary';
      }
    }

    switch (priority) {
      case 'urgent':
        return 'text-bg-danger';
      case 'high':
        return 'text-bg-warning';
      case 'medium':
        return 'text-bg-info';
      default:
        return 'text-bg-secondary';
    }
  }
}
