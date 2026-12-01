class CreateDailyUpdates < ActiveRecord::Migration[8.1]
  def change
    create_table :daily_updates do |t|
      t.references :user, null: false, foreign_key: true
      t.date :date, null: false
      t.text :yesterday, null: false
      t.text :today, null: false
      t.text :blockers
      t.timestamps
    end
    add_index :daily_updates, %i[user_id date], unique: true
  end
end