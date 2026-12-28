
# CLIMORA - Historical Temperature Estimation
# Random Forest Regression using Vadodara weather data

if (!requireNamespace("randomForest", quietly = TRUE)) {
  stop("Install randomForest first.")
}

library(randomForest)

# Project paths
project_dir <- normalizePath(".", winslash = "/", mustWork = TRUE)
data_file <- file.path(project_dir, "data", "weather.csv")
model_dir <- file.path(project_dir, "models")

dir.create(model_dir, showWarnings = FALSE, recursive = TRUE)

cat("Reading historical weather dataset...\n")

# Read CSV after metadata lines
weather <- read.csv(
  data_file,
  skip = 3,
  header = TRUE,
  stringsAsFactors = FALSE,
  check.names = FALSE
)

if (ncol(weather) < 10) {
  stop("Expected 10 weather columns. Check the CSV format.")
}

weather <- weather[, 1:10]

names(weather) <- c(
  "time", "temperature", "weather_code", "rain",
  "wind_speed", "cloud_cover", "precipitation",
  "humidity", "dew_point", "wind_direction"
)

# Clean data
weather$time <- as.POSIXct(
  weather$time,
  format = "%Y-%m-%dT%H:%M",
  tz = "Asia/Kolkata"
)

numeric_columns <- names(weather)[-1]

for (column in numeric_columns) {
  weather[[column]] <- suppressWarnings(
    as.numeric(weather[[column]])
  )
}

weather <- weather[
  !is.na(weather$time) &
    complete.cases(weather[, numeric_columns]),
]

weather <- weather[order(weather$time), ]

if (nrow(weather) < 100) {
  stop("Not enough valid weather records.")
}

cat("Valid records:", nrow(weather), "\n")

# Time features
weather$hour <- as.integer(format(weather$time, "%H"))
weather$month <- as.integer(format(weather$time, "%m"))
weather$day_of_year <- as.integer(format(weather$time, "%j"))

# Features exclude the target temperature
model_data <- weather[, c(
  "temperature",
  "weather_code",
  "rain",
  "wind_speed",
  "cloud_cover",
  "precipitation",
  "humidity",
  "dew_point",
  "wind_direction",
  "hour",
  "month",
  "day_of_year"
)]

# Chronological split
split_index <- floor(nrow(model_data) * 0.80)

train_data <- model_data[1:split_index, ]
test_data <- model_data[(split_index + 1):nrow(model_data), ]

# Remove target from predictors to prevent leakage
train_features <- train_data[, names(train_data) != "temperature"]
test_features <- test_data[, names(test_data) != "temperature"]

cat("Training Random Forest...\n")
cat("Training records:", nrow(train_data), "\n")
cat("Testing records:", nrow(test_data), "\n")

set.seed(42)

model <- randomForest(
  x = train_features,
  y = train_data$temperature,
  ntree = 300,
  importance = TRUE
)

cat("Generating test estimates...\n")

predictions <- predict(model, newdata = test_features)
actual <- test_data$temperature

# Evaluation
mae <- mean(abs(actual - predictions))
rmse <- sqrt(mean((actual - predictions)^2))

squared_error <- sum((actual - predictions)^2)
total_variation <- sum((actual - mean(actual))^2)

r_squared <- if (total_variation == 0) {
  NA
} else {
  1 - squared_error / total_variation
}

metrics <- data.frame(
  metric = c("MAE", "RMSE", "R_squared"),
  value = c(mae, rmse, r_squared)
)

# Save model and evaluation files
saveRDS(model, file.path(model_dir, "climora_model.rds"))

write.csv(
  metrics,
  file.path(model_dir, "metrics.csv"),
  row.names = FALSE
)

write.csv(
  data.frame(
    actual_temperature = actual,
    predicted_temperature = as.numeric(predictions)
  ),
  file.path(model_dir, "predictions.csv"),
  row.names = FALSE
)

importance <- as.data.frame(importance(model))
importance$feature <- rownames(importance)

write.csv(
  importance,
  file.path(model_dir, "feature_importance.csv"),
  row.names = FALSE
)

# Display results
cat("\n====================================\n")
cat("       CLIMORA MODEL RESULTS        \n")
cat("====================================\n")
cat("Valid records:", nrow(model_data), "\n")
cat("Training records:", nrow(train_data), "\n")
cat("Testing records:", nrow(test_data), "\n")
cat("MAE:", round(mae, 3), "degrees C\n")
cat("RMSE:", round(rmse, 3), "degrees C\n")
cat("R-squared:", round(r_squared, 4), "\n")
cat("Model files saved in models/.\n")
cat("====================================\n")
