class TaskPolicy < ApplicationPolicy
  def show?    = user.can?("projects.view_all") || project_member?
  def create?  = user.can?("tasks.create")
  def update?  = user.can?("tasks.edit_any")
  def destroy? = user.can?("tasks.delete")

  def move?
    return true if user.can?("tasks.move_any")

    user.can?("tasks.move_own") && record.assignee_id == user.id
  end

  def comment?  = show? && user.can?("tasks.comment")
  def subtasks? = show? && user.can?("tasks.subtasks")
  def log_time? = show? && user.can?("tasks.log_time")

  private

  def project_member?
    record.project.project_members.exists?(user_id: user.id)
  end
end
