class CreateTimesheets < ActiveRecord::Migration[8.1]
  def change
    create_table :timesheets do |t|
      t.references :user, null: false, foreign_key: true
      t.date :week_start_date, null: false
      t.integer :status, null: false, default: 0
      t.references :reviewer, foreign_key: { to_table: :users }
      t.text :review_note
      t.timestamps
    end
    add_index :timesheets, %i[user_id week_start_date], unique: true
  end
end