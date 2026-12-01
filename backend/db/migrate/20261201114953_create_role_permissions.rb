class CreateRolePermissions < ActiveRecord::Migration[8.1]
  def change
    create_table :role_permissions do |t|
      t.integer :role, null: false # 0: employee, 1: manager (matches User.roles)
      t.references :permission, null: false, foreign_key: true
      t.boolean :allowed, null: false, default: false
      t.timestamps
    end
    add_index :role_permissions, %i[role permission_id], unique: true
  end
end