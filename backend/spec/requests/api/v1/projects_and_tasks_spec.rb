require "swagger_helper"

RSpec.describe "Api::V1::ProjectsAndTasks", type: :request do
  let!(:manager)  { User.create!(name: "Mgr", email: "m@test.com", password: "Password123!", role: :manager) }
  let!(:emp1)     { User.create!(name: "Emp1", email: "e1@test.com", password: "Password123!", role: :employee) }
  let!(:emp2)     { User.create!(name: "Emp2", email: "e2@test.com", password: "Password123!", role: :employee) }
  let!(:project)  { Project.create!(name: "Alpha", key: "ALPH") }
  let!(:todo_col) { project.workflow_columns.find_by!(name: "To Do") }
  let!(:prog_col) { project.workflow_columns.find_by!(name: "In Progress") }
  let!(:task) do
    project.tasks.create!(
      workflow_column: todo_col,
      assignee: emp1,
      creator: manager,
      key: "ALPH-1",
      title: "Build login UI",
      priority: :high,
      position: 0
    )
  end

  before do
    ProjectMember.create!(project: project, user: manager)
    ProjectMember.create!(project: project, user: emp1)
    ProjectMember.create!(project: project, user: emp2)
  end

  path "/api/v1/permissions" do
    get "Fetch Role-Permission Matrix" do
      tags "Permissions"
      produces "application/json"

      response "200", "matrix returned for manager" do
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(manager)}" }
        run_test! do
          expect(json_body["permissions"].size).to eq(19)
        end
      end

      response "403", "forbidden for employee" do
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(emp1)}" }
        run_test! do
          expect(json_body.dig("error", "code")).to eq("forbidden")
        end
      end
    end
  end

  path "/api/v1/projects/{project_id}/board" do
    get "Get Kanban board columns and tasks" do
      tags "Projects"
      produces "application/json"
      parameter name: :project_id, in: :path, type: :integer

      response "200", "board returned" do
        let(:project_id) { project.id }
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(emp1)}" }
        run_test! do
          expect(json_body["columns"].size).to eq(5)
          expect(json_body["columns"].first["tasks"].first["key"]).to eq("ALPH-1")
        end
      end
    end
  end

  path "/api/v1/tasks/{id}/move" do
    patch "Move a task across columns or reorder" do
      tags "Tasks"
      consumes "application/json"
      produces "application/json"
      parameter name: :id, in: :path, type: :string
      parameter name: :move_params, in: :body, schema: {
        type: :object,
        properties: {
          workflow_column_id: { type: :integer },
          position: { type: :integer }
        },
        required: %w[workflow_column_id position]
      }

      response "200", "assignee moves own task" do
        let(:id) { task.id }
        let(:move_params) { { workflow_column_id: prog_col.id, position: 0 } }
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(emp1)}" }
        run_test! do
          expect(json_body.dig("task", "workflow_column_id")).to eq(prog_col.id)
        end
      end

      response "403", "employee cannot move someone else's task" do
        let(:id) { task.id }
        let(:move_params) { { workflow_column_id: prog_col.id, position: 0 } }
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(emp2)}" }
        run_test! do
          expect(json_body.dig("error", "code")).to eq("forbidden")
        end
      end
    end
  end
end
