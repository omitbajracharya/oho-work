class PermissionPolicy < ApplicationPolicy
  def index?  = user.can?("permissions.manage")
  def update? = user.can?("permissions.manage")
end
