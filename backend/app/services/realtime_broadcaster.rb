class RealtimeBroadcaster
  def self.board_event(project, event:, task_id: nil, actor: nil)
    return unless project

    ProjectBoardChannel.broadcast_to(
      project,
      {
        event: event,
        project_id: project.id,
        task_id: task_id,
        actor_name: actor&.name,
        timestamp: Time.current.iso8601
      }
    )
  end

  def self.notify_user(user, title:, message:, category: "info")
    return unless user

    NotificationsChannel.broadcast_to(
      user,
      {
        id: "#{Time.current.to_f}-#{SecureRandom.hex(4)}",
        title: title,
        message: message,
        category: category,
        created_at: Time.current.iso8601
      }
    )
  end

  def self.notify_managers(title:, message:, category: "info")
    ActionCable.server.broadcast(
      "managers_notifications",
      {
        id: "#{Time.current.to_f}-#{SecureRandom.hex(4)}",
        title: title,
        message: message,
        category: category,
        created_at: Time.current.iso8601
      }
    )
  end
end