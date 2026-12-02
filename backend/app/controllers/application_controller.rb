class ApplicationController < ActionController::API
  include Pundit::Authorization

  before_action :authenticate_user!

  rescue_from ActiveRecord::RecordNotFound, with: :render_not_found
  rescue_from ActiveRecord::RecordInvalid, with: :render_unprocessable_entity
  rescue_from Pundit::NotAuthorizedError, with: :render_forbidden
  rescue_from ActionController::ParameterMissing, with: :render_bad_request
  rescue_from Date::Error, with: :render_invalid_date

  private

  attr_reader :current_user

  def authenticate_user!
    header = request.headers["Authorization"]
    token = header&.split(" ")&.last
    return render_error(code: "missing_token", message: "Missing authentication token.", status: :unauthorized) if token.blank?

    payload = Auth::JwtService.decode(token)
    @current_user = User.find_by(id: payload[:sub])
    render_error(code: "invalid_token", message: "Invalid authentication token.", status: :unauthorized) unless @current_user
  rescue JWT::ExpiredSignature
    render_error(code: "token_expired", message: "Access token has expired.", status: :unauthorized)
  rescue JWT::DecodeError
    render_error(code: "invalid_token", message: "Invalid authentication token.", status: :unauthorized)
  end

 def render_error(code:, message:, status:, details: [])
    render json: {
      status: Rack::Utils.status_code(status),
      error: { code: code, message: message, details: details }
    }, status: status
  end

  def render_forbidden
    render_error(code: "forbidden", message: "You are not authorized to perform this action.", status: :forbidden)
  end

  def render_not_found(exception)
    render_error(code: "not_found", message: exception.message, status: :not_found)
  end

  def render_unprocessable_entity(exception)
    render_error(
      code: "validation_error",
      message: "Validation failed.",
      details: exception.record.errors.full_messages,
      status: :unprocessable_entity
    )
  end

  def render_bad_request(exception)
    render_error(code: "bad_request", message: exception.message, status: :bad_request)
  end

  def render_invalid_date
    render_error(code: "invalid_date", message: "Invalid date format. Expected YYYY-MM-DD.", status: :unprocessable_entity)
  end
end
