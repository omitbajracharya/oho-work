class ProjectPolicy < ApplicationPolicy
  def index?          = true
  def show?           = user.can?("projects.view_all") || member?
  def create?         = user.can?("projects.create")
  def update?         = user.can?("projects.update")
  def archive?        = user.can?("projects.archive")
  def destroy?        = archive?
  def manage_members? = user.can?("projects.members")

  class Scope < ApplicationPolicy::Scope
    def resolve
      if user.can?("projects.view_all")
        scope.all
      else
        scope.joins(:project_members).where(project_members: { user_id: user.id })
      end
    end
  end

  private

  def member?
    record.project_members.exists?(user_id: user.id)
  end
end