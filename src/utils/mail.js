import Mailgen from 'mailgen';
import nodemailer from 'nodemailer';
const sendEmail = async (options) => {
    const mailGenerator = new Mailgen({
        theme: 'default',
        product: {
            name: 'Project Management',
            link: 'https://taskmanagerlink.com/'
        }
    });

    const emailTextual=mailGenerator.generatePlaintext(options.mailgenContent);
    const emailHtml=mailGenerator.generate(options.mailgenContent);

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT,
        secure: false, //true for 465, false for other ports
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    });

    const mail={
        from: `"Project Management" <no-reply@project.dev>`,
        to: "8eeb7ed1-61cf-4d88-812e-5b3bcf3113b4@mailslurp.biz",
        subject:options.subject,
        text:emailTextual,
        html:emailHtml
    }

    try{
        await transporter.verify();
        console.log("SMTP connection OK");
        await transporter.sendMail(mail);
        console.log("Email sent successfully to ");
    }catch(err){
        console.log("Email not sent- service failed silently ",err);
    }


};

const emailVerificationMailgenContent = (username, verificationUrl) => {
    return ({

        body: {
            name: username,
            intro: "Welcome to Project Management! Please verify your email address.",
            action: {
                instructions: "Click the button below to verify your email address:",
                button: {
                    color: "#22BC66",
                    text: "Verify Email",
                    link: verificationUrl
                }
            },
            outro: "Need help?Contact us .If you didn't create an account, no further action is needed."
        }
    });
};

const forgotPasswordemailContent = (username, passwordResetUrl) => {
    return ({

        body: {
            name: username,
            intro: "We got a request to reset your password of the account!",
            action: {
                instructions: "To reset your password, click the button below:",
                button: {
                    color: "#22BC66",
                    text: "Reset Password",
                    link: passwordResetUrl
                }
            },
            outro: "Need help?Contact us .If you didn't create an account, no further action is needed."
        }
    });
};

export { emailVerificationMailgenContent, forgotPasswordemailContent,sendEmail };
