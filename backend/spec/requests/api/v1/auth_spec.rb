require "swagger_helper"

RSpec.describe "Api::V1::Auth", type: :request do
  let!(:user) { User.create!(name: "Test Manager", email: "mgr@test.com", password: "Password123!", role: :manager) }

  path "/api/v1/auth/login" do
    post "Authenticate user and issue JWT pair" do
      tags "Auth"
      consumes "application/json"
      produces "application/json"
      security []
      parameter name: :credentials, in: :body, schema: {
        type: :object,
        properties: {
          email: { type: :string, example: "manager@oho.com.np" },
          password: { type: :string, example: "Password123!" }
        },
        required: %w[email password]
      }

      response "200", "login successful" do
        let(:credentials) { { email: user.email, password: "Password123!" } }
        run_test! do
          expect(json_body["access_token"]).to be_present
          expect(json_body["refresh_token"]).to be_present
          expect(json_body.dig("user", "permissions")).to include("projects.create")
        end
      end

      response "401", "invalid credentials" do
        let(:credentials) { { email: user.email, password: "WrongPassword!" } }
        run_test! do
          expect(json_body["status"]).to eq(401)
          expect(json_body.dig("error", "code")).to eq("invalid_credentials")
        end
      end

      response "423", "account locked after 5 failed attempts" do
        before { 5.times { user.record_failed_attempt! } }
        let(:credentials) { { email: user.email, password: "Password123!" } }
        run_test! do
          expect(json_body["status"]).to eq(423)
          expect(json_body.dig("error", "code")).to eq("account_locked")
        end
      end
    end
  end

  path "/api/v1/auth/refresh" do
    post "Rotate refresh token and issue new access token" do
      tags "Auth"
      consumes "application/json"
      produces "application/json"
      security []
      parameter name: :payload, in: :body, schema: {
        type: :object,
        properties: { refresh_token: { type: :string } },
        required: %w[refresh_token]
      }

      response "200", "tokens rotated" do
        let(:login_result) { Auth::LoginService.call(email: user.email, password: "Password123!") }
        let(:payload) { { refresh_token: login_result.refresh_token } }
        run_test! do
          expect(json_body["access_token"]).to be_present
          expect(json_body["refresh_token"]).not_to eq(login_result.refresh_token)
        end
      end

      response "401", "reused or invalid refresh token" do
        let(:payload) { { refresh_token: "invalid_token" } }
        run_test! do
          expect(json_body.dig("error", "code")).to eq("invalid_refresh_token")
        end
      end
    end
  end

  path "/api/v1/auth/me" do
    get "Get current authenticated user and permissions" do
      tags "Auth"
      produces "application/json"

      response "200", "current user returned" do
        let(:Authorization) { "Bearer #{Auth::JwtService.encode(user)}" }
        run_test! do
          expect(json_body.dig("user", "email")).to eq(user.email)
        end
      end

      response "401", "expired token rejected with token_expired code" do
        let(:expired_jwt) do
          JWT.encode({ sub: user.id, role: user.role, exp: 5.minutes.ago.to_i }, Auth::JwtService.secret, "HS256")
        end
        let(:Authorization) { "Bearer #{expired_jwt}" }
        run_test! do
          expect(json_body["status"]).to eq(401)
          expect(json_body.dig("error", "code")).to eq("token_expired")
        end
      end
    end
  end
end
