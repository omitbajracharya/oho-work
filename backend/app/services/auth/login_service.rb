require "digest"

module Auth
  class LoginService
    Result = Struct.new(:success?, :user, :access_token, :refresh_token, :error_code, :error_message, :status, keyword_init: true)

    def self.call(email:, password:)
      new(email: email, password: password).call
    end

    def initialize(email:, password:)
      @email = email.to_s.strip.downcase
      @password = password.to_s
    end

    def call
      user = User.find_by(email: @email)
      return invalid_credentials unless user

      if user.locked?
        return Result.new(
          success?: false,
          error_code: "account_locked",
          error_message: "Account is locked due to too many failed attempts. Try again in 15 minutes.",
          status: :locked
        )
      end

      unless user.authenticate(@password)
        user.record_failed_attempt!
        return invalid_credentials
      end

      user.reset_failed_attempts!
      issue_tokens(user)
    end

    private

    def invalid_credentials
      Result.new(
        success?: false,
        error_code: "invalid_credentials",
        error_message: "Invalid email or password",
        status: :unauthorized
      )
    end

    def issue_tokens(user)
      raw_refresh = SecureRandom.hex(48)
      user.refresh_tokens.create!(
        token_digest: Digest::SHA256.hexdigest(raw_refresh),
        expires_at: 7.days.from_now
      )

      Result.new(
        success?: true,
        user: user,
        access_token: JwtService.encode(user),
        refresh_token: raw_refresh,
        status: :ok
      )
    end
  end
end
