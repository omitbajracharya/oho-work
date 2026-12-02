class CreateRolesAndConvertRoleColumns < ActiveRecord::Migration[8.0]
  def up
    create_table :roles do |t|
      t.string :key, null: false
      t.string :name, null: false
      t.string :description
      t.boolean :is_system, null: false, default: false
      t.timestamps
    end
    add_index :roles, :key, unique: true

    users_role_col = connection.columns(:users).find { |c| c.name == "role" }
    if users_role_col&.type == :integer
      add_column :users, :role_key, :string, default: "employee", null: false
      execute <<~SQL
        UPDATE users
        SET role_key = CASE role
          WHEN 1 THEN 'manager'
          ELSE 'employee'
        END
      SQL
      remove_column :users, :role
      rename_column :users, :role_key, :role
      add_index :users, :role
    end

    rp_role_col = connection.columns(:role_permissions).find { |c| c.name == "role" }
    if rp_role_col&.type == :integer
      add_column :role_permissions, :role_key, :string, default: "employee", null: false
      execute <<~SQL
        UPDATE role_permissions
        SET role_key = CASE role
          WHEN 1 THEN 'manager'
          ELSE 'employee'
        END
      SQL
      remove_index :role_permissions, column: [:role, :permission_id], if_exists: true
      remove_column :role_permissions, :role
      rename_column :role_permissions, :role_key, :role
      add_index :role_permissions, [:role, :permission_id], unique: true
    end

    execute <<~SQL
      INSERT INTO roles (key, name, description, is_system, created_at, updated_at)
      VALUES
        ('employee', 'Employee', 'Standard team member access for tasks, standups, and timesheets', true, NOW(), NOW()),
        ('manager', 'Manager', 'Full workspace leadership, approvals, and administration', true, NOW(), NOW())
      ON CONFLICT (key) DO NOTHING;
    SQL
  end

  def down
    drop_table :roles if table_exists?(:roles)
  end
end
