class DailyUpdatePolicy < ApplicationPolicy
  def index?   = true
  def create?  = user.can?("updates.submit")
  def update?  = user.can?("updates.submit") && record.user_id == user.id && record.date == Date.current
  def pending? = user.can?("updates.view_team") || user.can?("updates.remind")

  class Scope < ApplicationPolicy::Scope
    def resolve
      if user.can?("updates.view_team")
        scope.all
      else
        scope.where(user_id: user.id)
      end
    end
  end
end
