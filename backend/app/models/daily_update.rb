class DailyUpdate < ApplicationRecord
  belongs_to :user

  validates :date, presence: true, uniqueness: { scope: :user_id, message: "already has an update for today" }
  validates :yesterday, :today, presence: true
end
