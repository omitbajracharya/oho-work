require "swagger_helper"

RSpec.describe "Api::V1::Reporting", type: :request do
  let!(:manager)  { User.create!(name: "Mgr", email: "m2@test.com", password: "Password123!", role: :manager) }
  let!(:employee) { User.create!(name: "Emp", email: "e3@test.com", password: "Password123!", role: :employee) }

  path "/api/v1/daily_updates" do
    post "Submit daily standup update" do
      tags "Daily Updates"
      consumes "application/json"
      produces "application/json"
      parameter name: :payload, in: :body, schema: {
        type: :object,
        properties: {
          daily_update: {
            type: :object,
            properties: {
              yesterday: { type: :string },
              today: { type: :string },
              blockers: { type: :string }
            }
          }
        }
      }

      response "201", "daily update created" do
        let(:payload) { { daily_update: { yesterday: "API auth", today: "Angular setup", blockers: "None" } } }
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(employee)}" }
        run_test! do
          expect(json_body.dig("daily_update", "today")).to eq("Angular setup")
        end
      end
    end
  end

  path "/api/v1/timesheets/{id}/approve" do
    patch "Approve a submitted timesheet" do
      tags "Timesheets"
      consumes "application/json"
      produces "application/json"
      parameter name: :id, in: :path, type: :integer

      response "200", "timesheet approved by manager" do
        let(:ts) { Timesheet.create!(user: employee, week_start_date: Date.current.beginning_of_week, status: :submitted) }
        let(:id) { ts.id }
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(manager)}" }
        run_test! do
          expect(json_body.dig("timesheet", "status")).to eq("approved")
        end
      end
    end
  end

  path "/api/v1/dashboard" do
    get "Get role-aware dashboard summary" do
      tags "Dashboard"
      produces "application/json"

      response "200", "dashboard summary returned" do
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(manager)}" }
        run_test! do
          expect(json_body["dashboard"]).to have_key("team")
        end
      end
    end
  end
end
