class AppError(Exception):
    """Error with an HTTP status, serialised as {"error": message}."""

    def __init__(self, message: str, status: int = 500):
        super().__init__(message)
        self.message = message
        self.status = status
