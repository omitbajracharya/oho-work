module Auth
  class JwtService
    ALGORITHM = "HS256".freeze
    ACCESS_EXPIRY = 15.minutes

    def self.encode(user)
      payload = {
        sub: user.id,
        role: user.role,
        exp: ACCESS_EXPIRY.from_now.to_i
      }
      JWT.encode(payload, secret, ALGORITHM)
    end

    def self.decode(token)
      decoded = JWT.decode(token, secret, true, { algorithm: ALGORITHM })
      decoded.first.with_indifferent_access
    end

    def self.secret
      ENV.fetch("JWT_SECRET") { Rails.application.secret_key_base }
    end
  end
end
