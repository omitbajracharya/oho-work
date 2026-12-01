class CreateWorkflowColumns < ActiveRecord::Migration[8.1]
  def change
    create_table :workflow_columns do |t|
      t.references :project, null: false, foreign_key: true
      t.string :name, null: false
      t.integer :position, null: false, default: 0
      t.integer :wip_limit
      t.timestamps
    end
    add_index :workflow_columns, %i[project_id position]
  end
end