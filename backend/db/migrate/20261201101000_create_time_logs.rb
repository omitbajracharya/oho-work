class CreateTimeLogs < ActiveRecord::Migration[8.1]
  def change
    create_table :time_logs do |t|
      t.references :task, null: false, foreign_key: true
      t.references :user, null: false, foreign_key: true
      t.decimal :hours, precision: 4, scale: 2, null: false
      t.date :logged_on, null: false
      t.text :note
      t.timestamps
    end
    add_index :time_logs, %i[user_id logged_on]
  end
end