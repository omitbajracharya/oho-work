class Timesheet < ApplicationRecord
  enum :status, { draft: 0, submitted: 1, approved: 2, rejected: 3 }, default: :draft

  belongs_to :user
  belongs_to :reviewer, class_name: "User", optional: true

  validates :week_start_date, presence: true, uniqueness: { scope: :user_id }
end
