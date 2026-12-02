class EnsureLockoutColumnsOnUsers < ActiveRecord::Migration[8.0]
  def change
    add_column :users, :failed_attempts, :integer, default: 0, null: false unless column_exists?(:users, :failed_attempts)
    add_column :users, :locked_until, :datetime unless column_exists?(:users, :locked_until)
  end
end
