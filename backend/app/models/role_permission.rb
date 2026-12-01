class RolePermission < ApplicationRecord
  enum :role, { employee: 0, manager: 1 }

  belongs_to :permission

  validates :role, presence: true
  validates :permission_id, uniqueness: { scope: :role }
end
