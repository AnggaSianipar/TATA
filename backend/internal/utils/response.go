package utils

import (
	"strconv"

	"github.com/gin-gonic/gin"
)

func Success(c *gin.Context, httpStatus int, message string, data any) {
	c.JSON(httpStatus, gin.H{
		"status":  "success",
		"message": message,
		"data":    data,
	})
}

func Error(c *gin.Context, httpStatus int, message string) {
	c.JSON(httpStatus, gin.H{
		"status":  "error",
		"message": message,
		"data":    nil,
	})
}

func ParsePagination(c *gin.Context) (page, limit, offset int) {
	page = parsePositiveQuery(c.Query("page"), 1)
	limit = parsePositiveQuery(c.Query("limit"), 10)
	if limit > 50 {
		limit = 50
	}
	return page, limit, (page - 1) * limit
}

func parsePositiveQuery(value string, fallback int) int {
	parsed, err := strconv.Atoi(value)
	if err != nil || parsed <= 0 {
		return fallback
	}
	return parsed
}
