class WorkflowColumn < ApplicationRecord
  belongs_to :project
  has_many :tasks, -> { order(:position) }, dependent: :restrict_with_error

  validates :name, presence: true
  validates :position, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validates :wip_limit, numericality: { only_integer: true, greater_than: 0 }, allow_nil: true
end
