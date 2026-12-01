class Project < ApplicationRecord
  DEFAULT_COLUMNS = [
    "To Do",
    "In Progress",
    "In Review",
    "QA Testing",
    "Done"
  ].freeze

  has_many :project_members, dependent: :destroy
  has_many :members, through: :project_members, source: :user
  has_many :workflow_columns, -> { order(:position) }, dependent: :destroy
  has_many :tasks, dependent: :destroy

  before_validation { self.key = key.to_s.strip.upcase }
  after_create :create_default_columns

  validates :name, presence: true
  validates :key, presence: true, uniqueness: true, format: {
    with: /\A[A-Z]{2,6}\z/,
    message: "must be 2 to 6 uppercase letters"
  }

  scope :active, -> { where(archived: false) }

  private

  def create_default_columns
    DEFAULT_COLUMNS.each_with_index do |col_name, idx|
      workflow_columns.create!(name: col_name, position: idx)
    end
  end
end
