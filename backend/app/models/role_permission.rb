class RolePermission < ApplicationRecord
  belongs_to :permission

  validates :role, presence: true
  validates :permission_id, uniqueness: { scope: :role }

  def role=(value)
    super(value.present? ? value.to_s : value)
  end
end
