class NotificationsChannel < ApplicationCable::Channel
  def subscribed
    stream_for current_user
    if current_user.can?("updates.view_team") || current_user.can?("timesheets.review")
      stream_from "managers_notifications"
    end
  end
end