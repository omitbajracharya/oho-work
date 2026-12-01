class ApplicationController < ActionController::API
  include Pundit::Authorization

  before_action :authenticate_user!

  rescue_from ActiveRecord::RecordNotFound, with: :render_not_found
  rescue_from ActiveRecord::RecordInvalid, with: :render_unprocessable_entity
  rescue_from Pundit::NotAuthorizedError, with: :render_forbidden
  rescue_from ActionController::ParameterMissing, with: :render_bad_request

  private

  attr_reader :current_user

  def authenticate_user!
    header = request.headers["Authorization"]
    token = header&.split(" ")&.last
    return render_unauthorized("Missing authentication token.") if token.blank?

    payload = Auth::JwtService.decode(token)
    @current_user = User.find_by(id: payload[:sub])
    render_unauthorized("Invalid authentication token.") unless @current_user
  rescue JWT::ExpiredSignature
    render_unauthorized("Token has expired.")
  rescue JWT::DecodeError
    render_unauthorized("Invalid authentication token.")
  end

  def render_error(code:, message:, status:, details: [])
    render json: { error: { code: code, message: message, details: details } }, status: status
  end

  def render_unauthorized(message = "Unauthorized")
    render_error(code: "unauthorized", message: message, status: :unauthorized)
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
end
