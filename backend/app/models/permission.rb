class Permission < ApplicationRecord
  has_many :role_permissions, dependent: :destroy

  validates :key, presence: true, uniqueness: true
  validates :name, :module_name, presence: true
end
