class User < ApplicationRecord
  has_secure_password

  enum :role, { employee: 0, manager: 1 }, default: :employee

  has_many :refresh_tokens, dependent: :destroy
  has_many :project_members, dependent: :destroy
  has_many :projects, through: :project_members
  has_many :assigned_tasks, class_name: "Task", foreign_key: :assignee_id, dependent: :nullify
  has_many :created_tasks, class_name: "Task", foreign_key: :creator_id, dependent: :restrict_with_error
  has_many :comments, dependent: :destroy
  has_many :time_logs, dependent: :destroy
  has_many :daily_updates, dependent: :destroy
  has_many :timesheets, dependent: :destroy

  normalizes :email, with: ->(e) { e.strip.downcase }

  validates :name, presence: true
  validates :email, presence: true, uniqueness: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :password, length: { minimum: 8 }, if: -> { new_record? || !password.nil? }

  LOCK_DURATION = 15.minutes
  MAX_FAILED_ATTEMPTS = 5

  def locked?
    locked_at.present? && locked_at > LOCK_DURATION.ago
  end

  def record_failed_attempt!
    attempts = failed_attempts + 1
    if attempts >= MAX_FAILED_ATTEMPTS
      update!(failed_attempts: attempts, locked_at: Time.current)
    else
      update!(failed_attempts: attempts)
    end
  end

  def reset_failed_attempts!
    update!(failed_attempts: 0, locked_at: nil) if failed_attempts.positive? || locked_at.present?
  end

  def permission_keys
    @permission_keys ||= Permission
      .joins(:role_permissions)
      .where(role_permissions: { role: User.roles[role], allowed: true })
      .pluck(:key)
      .to_set
  end

  def can?(permission_key)
    permission_keys.include?(permission_key.to_s)
  end
end