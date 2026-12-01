class CreateTasks < ActiveRecord::Migration[8.1]
  def change
    create_table :tasks do |t|
      t.references :project, null: false, foreign_key: true
      t.references :workflow_column, null: false, foreign_key: true
      t.references :assignee, foreign_key: { to_table: :users }
      t.references :creator, null: false, foreign_key: { to_table: :users }
      t.string :key, null: false
      t.string :title, null: false
      t.text :description
      t.integer :priority, null: false, default: 1
      t.integer :position, null: false, default: 0
      t.date :due_date
      t.timestamps
    end
    add_index :tasks, :key, unique: true
    add_index :tasks, %i[workflow_column_id position]
  end
end