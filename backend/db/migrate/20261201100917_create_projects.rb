class CreateProjects < ActiveRecord::Migration[8.1]
  def change
    create_table :projects do |t|
      t.string :name, null: false
      t.string :key, null: false
      t.text :description
      t.boolean :archived, null: false, default: false
      t.integer :tasks_sequence, null: false, default: 0
      t.timestamps
    end
    add_index :projects, :key, unique: true
  end
end