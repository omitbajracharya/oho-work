class CreatePermissions < ActiveRecord::Migration[8.1]
  def change
    create_table :permissions do |t|
      t.string :key, null: false
      t.string :name, null: false
      t.string :module_name, null: false
      t.timestamps
    end
    add_index :permissions, :key, unique: true
  end
end