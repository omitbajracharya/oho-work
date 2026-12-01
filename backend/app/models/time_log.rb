class TimeLog < ApplicationRecord
  belongs_to :task
  belongs_to :user

  validates :hours, presence: true, numericality: { greater_than: 0, less_than_or_equal_to: 24 }
  validates :logged_on, presence: true
  validate :logged_on_not_in_future

  private

  def logged_on_not_in_future
    return if logged_on.blank?

    errors.add(:logged_on, "cannot be in the future") if logged_on > Date.current
  end
end
