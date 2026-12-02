class TimesheetPolicy < ApplicationPolicy
  def index?  = true
  def show?   = user.can?("timesheets.review") || record.user_id == user.id
  def create? = user.can?("timesheets.submit")
  def submit? = user.can?("timesheets.submit") && record.user_id == user.id
  def review? = user.can?("timesheets.review")

  class Scope < ApplicationPolicy::Scope
    def resolve
      if user.can?("timesheets.review")
        scope.all
      else
        scope.where(user_id: user.id)
      end
    end
  end
end
