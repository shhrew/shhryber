package services

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/shhrew/shhryber/api/internal/database/db"
)

type Repository interface {
	db.Querier
	InTx(ctx context.Context, fn func(q db.Querier) error) error
}

type ErrorType int

const (
	ErrorTypeInvalid ErrorType = iota + 1
	ErrorTypeNotFound
	ErrorTypeConflict
	ErrorTypeUnauthorized
	ErrorTypeForbidden
	ErrorTypeUpstream
	ErrorTypeInternal
)

// PublicError is a failure with a message that is safe to show the client.
type PublicError struct {
	Type ErrorType
	Msg  string
}

func (e *PublicError) Error() string { return e.Msg }

func newPublicError(typ ErrorType, msg string) *PublicError { return &PublicError{Type: typ, Msg: msg} }

func pgError(err error, conflict, notFound string) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case pgErr.Code == "23505" && conflict != "":
			return newPublicError(ErrorTypeConflict, conflict)
		case pgErr.Code == "23503" && notFound != "":
			return newPublicError(ErrorTypeNotFound, notFound)
		}
	}
	return err
}

func mapSlice[T, U any](in []T, f func(T) U) []U {
	out := make([]U, len(in))
	for i, v := range in {
		out[i] = f(v)
	}
	return out
}

func ptr[T any](v T, ok bool) *T {
	if !ok {
		return nil
	}
	return &v
}

func deref[T any](p *T) T {
	var zero T
	if p == nil {
		return zero
	}
	return *p
}
