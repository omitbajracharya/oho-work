class Role < ApplicationRecord
  has_many :users, foreign_key: :role, primary_key: :key, inverse_of: :role_record
  has_many :role_permissions, foreign_key: :role, primary_key: :key, dependent: :destroy

  before_validation :normalize_key

  validates :name, presence: true, length: { minimum: 2, maximum: 50 }
  validates :key, presence: true,
                  uniqueness: { case_sensitive: false },
                  format: {
                    with: /\A[a-z][a-z0-9_]{1,39}\z/,
                    message: "must start with a letter and use lowercase letters, numbers, or underscores"
                  }

  after_create :initialize_role_permissions

  private

  def normalize_key
    source = key.present? ? key : name
    self.key = source.to_s.strip.downcase.gsub(/[^a-z0-9]+/, "_").gsub(/\A_+|_+\z/, "")
  end

  def initialize_role_permissions
    Permission.find_each do |perm|
      RolePermission.find_or_create_by!(role: key, permission: perm) do |rp|
        rp.allowed = false
      end
    end
  end
end
