export default function InputError({ message, className = '', ...props }) {
    return message ? (
        <p
            {...props}
            role="alert"
            className={'text-m3-body-s font-medium text-m3-error ' + className}
        >
            {message}
        </p>
    ) : null;
}
