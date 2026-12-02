Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    allowed_origins = [
      "http://localhost:4200",
      ENV["FRONTEND_URL"]
    ].compact.flat_map { |o| o.split(",").map(&:strip) }.reject(&:empty?)

    origins(*allowed_origins)

    resource "*",
      headers: :any,
      methods: %i[get post put patch delete options head],
      expose: %w[Authorization],
      max_age: 600
  end
end
