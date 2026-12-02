package validation

import (
	"encoding/json"
	"errors"
	"reflect"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

var ErrBadJSON = errors.New("request body must be valid JSON with only the expected fields")

type Request interface {
	Normalize()
}

func Setup() {
	if v, ok := binding.Validator.Engine().(*validator.Validate); ok {
		v.RegisterTagNameFunc(func(f reflect.StructField) string {
			name := strings.SplitN(f.Tag.Get("json"), ",", 2)[0]
			if name == "-" {
				return ""
			}
			return name
		})
	}
}

func Bind(c *gin.Context, req Request) error {
	dec := json.NewDecoder(c.Request.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(req); err != nil {
		return ErrBadJSON
	}
	req.Normalize()
	if err := binding.Validator.ValidateStruct(req); err != nil {
		return err
	}
	if ch, ok := req.(Checker); ok {
		if fields := ch.Check(); len(fields) > 0 {
			return &FieldsError{Fields: fields}
		}
	}
	return nil
}

type Checker interface {
	Check() map[string]string
}

type FieldsError struct {
	Fields map[string]string
}

func (e *FieldsError) Error() string { return "validation failed" }

func FieldErrors(err error) map[string]string {
	var verrs validator.ValidationErrors
	if !errors.As(err, &verrs) {
		return nil
	}
	out := make(map[string]string, len(verrs))
	for _, fe := range verrs {
		out[fe.Field()] = message(fe)
	}
	return out
}

func message(fe validator.FieldError) string {
	switch fe.Tag() {
	case "required":
		return "is required"
	case "email":
		return "must be a valid email address"
	case "min":
		return "must be at least " + fe.Param() + " characters"
	case "max":
		return "must be at most " + fe.Param() + " characters"
	default:
		return "is invalid"
	}
}
