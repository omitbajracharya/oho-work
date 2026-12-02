class User < ApplicationRecord
  MAX_FAILED_ATTEMPTS = 5
  LOCK_DURATION = 15.minutes

  has_secure_password

  belongs_to :role_record, class_name: "Role", foreign_key: :role, primary_key: :key, optional: true
  has_many :refresh_tokens, dependent: :destroy
  has_many :project_members, dependent: :destroy
  has_many :projects, through: :project_members
  has_many :assigned_tasks, class_name: "Task", foreign_key: :assignee_id, dependent: :nullify
  has_many :created_tasks, class_name: "Task", foreign_key: :creator_id, dependent: :restrict_with_exception
  has_many :daily_updates, dependent: :destroy
  has_many :timesheets, dependent: :destroy
  has_many :time_logs, dependent: :destroy

  scope :managers, -> { where(role: "manager") }
  scope :employees, -> { where(role: "employee") }

  before_validation :normalize_email

  validates :name, presence: true, length: { minimum: 2, maximum: 100 }
  validates :email, presence: true, uniqueness: { case_sensitive: false }, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :role, presence: true
  validate :role_must_exist

  def role=(value)
    super(value.present? ? value.to_s : value)
  end

  def manager?
    role == "manager"
  end

  def employee?
    role == "employee"
  end

  def role_display_name
    role_record&.name || role.to_s.titleize
  end

  def can?(permission_key)
    RolePermission.joins(:permission)
                  .exists?(role: role, permissions: { key: permission_key }, allowed: true)
  end

  def permission_keys
    Permission.joins(:role_permissions)
              .where(role_permissions: { role: role, allowed: true })
              .pluck(:key)
  end

  def locked?
    locked_until.present? && locked_until > Time.current
  end

  def record_failed_attempt!
    new_count = failed_attempts.to_i + 1
    attrs = { failed_attempts: new_count }
    attrs[:locked_until] = LOCK_DURATION.from_now if new_count >= MAX_FAILED_ATTEMPTS
    update_columns(attrs)
  end

  def reset_failed_attempts!
    update_columns(failed_attempts: 0, locked_until: nil) if failed_attempts.to_i > 0 || locked_until.present?
  end

  private

  def normalize_email
    self.email = email.to_s.strip.downcase
  end

  def role_must_exist
    return if role.blank?
    return if %w[employee manager].include?(role)

    errors.add(:role, "is not a valid role") unless Role.exists?(key: role)
  end
end
