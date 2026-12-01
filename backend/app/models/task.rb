class Task < ApplicationRecord
  enum :priority, { low: 0, medium: 1, high: 2, urgent: 3 }, default: :medium

  belongs_to :project
  belongs_to :workflow_column
  belongs_to :assignee, class_name: "User", optional: true
  belongs_to :creator, class_name: "User"

  has_many :subtasks, dependent: :destroy
  has_many :comments, -> { order(created_at: :asc) }, dependent: :destroy
  has_many :time_logs, -> { order(logged_on: :desc) }, dependent: :destroy

  validates :title, presence: true
  validates :key, presence: true, uniqueness: true
  validates :position, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
end
