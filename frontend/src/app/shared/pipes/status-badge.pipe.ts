import { Pipe, PipeTransform } from '@angular/core';
import { TimesheetStatus } from '../../core/models/api.models';

@Pipe({
  name: 'statusBadge',
  standalone: true,
  pure: true
})
export class StatusBadgePipe implements PipeTransform {
  transform(status: TimesheetStatus): string {
    switch (status) {
      case 'approved':
        return 'text-bg-success';
      case 'submitted':
        return 'text-bg-primary';
      case 'rejected':
        return 'text-bg-danger';
      default:
        return 'text-bg-secondary';
    }
  }
}
