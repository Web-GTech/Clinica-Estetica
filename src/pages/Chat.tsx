import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Send, Mail, Users, Reply, Trash2, X } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface Message {
  id: string;
  from_user_id: string;
  to_role: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
  profiles: {
    full_name: string;
  };
  user_roles: Array<{
    role: string;
  }>;
}

const Chat = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentUserRole, setCurrentUserRole] = useState<string>("");
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [newMessage, setNewMessage] = useState({
    to_role: "recepcionista" as "recepcionista" | "medicacao" | "doutor",
    subject: "",
    message: "",
  });
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchMessages();
    
    // Realtime subscription
    const channel = supabase
      .channel('messages-realtime')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'messages' 
      }, () => {
        fetchMessages();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchMessages = async () => {
    const user = await supabase.auth.getUser();
    
    if (!user.data.user) return;
    
    const { data: userRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.data.user.id)
      .maybeSingle();

    if (!userRole) {
      console.error("User role not found");
      return;
    }

    setCurrentUserRole(userRole.role || "");

    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .or(`to_role.eq.${userRole.role},from_user_id.eq.${user.data.user.id}`)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Error fetching messages:", error);
      return;
    }

    // Para cada mensagem, buscar o profile e role do sender
    const messagesWithData = await Promise.all(
      (data || []).map(async (msg) => {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", msg.from_user_id)
          .maybeSingle();
        
        const { data: senderRole } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", msg.from_user_id)
          .maybeSingle();
        
        return {
          ...msg,
          profiles: profile || { full_name: "Usuário" },
          user_roles: senderRole ? [{ role: senderRole.role }] : []
        };
      })
    );

    setMessages(messagesWithData as any);
    
    // Marcar todas como lidas
    const unreadIds = messagesWithData
      .filter((msg) => !msg.is_read && msg.to_role === userRole.role)
      .map((msg) => msg.id);
    
    if (unreadIds.length > 0) {
      await supabase
        .from("messages")
        .update({ is_read: true })
        .in("id", unreadIds);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.subject.trim() || !newMessage.message.trim()) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha o assunto e a mensagem",
        variant: "destructive",
      });
      return;
    }

    try {
      const user = await supabase.auth.getUser();
      
      if (!user.data.user) {
        toast({
          title: "Erro",
          description: "Você precisa estar autenticado para enviar mensagens",
          variant: "destructive",
        });
        return;
      }

      const { error: messageError } = await supabase.from("messages").insert({
        from_user_id: user.data.user.id,
        to_role: newMessage.to_role,
        subject: newMessage.subject,
        message: newMessage.message,
      });

      if (messageError) throw messageError;

      // Criar notificação em tempo real
      const { error: notifError } = await supabase.from("notifications").insert({
        role: newMessage.to_role,
        title: `Nova mensagem: ${newMessage.subject}`,
        message: `Você recebeu uma nova mensagem`,
        type: "info",
      });

      if (notifError) console.error("Erro ao criar notificação:", notifError);

      toast({ title: "Mensagem enviada!" });
      setNewMessage({ to_role: replyingTo?.user_roles?.[0]?.role as any || "recepcionista", subject: "", message: "" });
      setReplyingTo(null);
      
      // Recarregar mensagens imediatamente após enviar
      await fetchMessages();
    } catch (error: any) {
      toast({
        title: "Erro ao enviar mensagem",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getRoleDisplay = (role: string) => {
    const roles: Record<string, string> = {
      recepcionista: "Recepção",
      medicacao: "Medicação",
      doutor: "Doutor",
    };
    return roles[role] || role;
  };

  const handleReply = (msg: Message) => {
    const senderRole = msg.user_roles?.[0]?.role || "";
    setReplyingTo(msg);
    setNewMessage({
      ...newMessage,
      to_role: senderRole as "recepcionista" | "medicacao" | "doutor",
      subject: `Re: ${msg.subject}`,
    });
  };

  const handleClearChat = async () => {
    try {
      const user = await supabase.auth.getUser();
      if (!user.data.user) return;

      const { error } = await supabase
        .from("messages")
        .delete()
        .or(`to_role.eq.${currentUserRole},from_user_id.eq.${user.data.user.id}`);

      if (error) throw error;

      setMessages([]);
      toast({ title: "Chat limpo com sucesso!" });
    } catch (error: any) {
      toast({
        title: "Erro ao limpar chat",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <DashboardLayout title="Chat entre Setores">
      <div className="flex flex-col lg:grid lg:grid-cols-3 gap-4 lg:gap-6 h-[calc(100vh-10rem)] lg:h-[calc(100vh-12rem)] px-2 lg:px-0">
        {/* Lista de Mensagens */}
        <div className="lg:col-span-2 flex flex-col h-full">
          <Card className="rounded-2xl lg:rounded-3xl h-full flex flex-col shadow-lg lg:shadow-xl border-0">
            <CardHeader className="border-b bg-gradient-to-r from-primary/10 to-secondary/10 py-3 lg:py-4">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 lg:gap-3 text-base lg:text-lg">
                  <div className="p-1.5 lg:p-2 rounded-lg lg:rounded-xl bg-primary/20">
                    <MessageSquare className="h-4 w-4 lg:h-5 lg:w-5 text-primary" />
                  </div>
                  <span className="hidden sm:inline">Conversas - {getRoleDisplay(currentUserRole)}</span>
                  <span className="sm:hidden">{getRoleDisplay(currentUserRole)}</span>
                </CardTitle>
                {messages.length > 0 && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 lg:h-9 text-xs lg:text-sm">
                        <Trash2 className="h-3.5 w-3.5 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
                        <span className="hidden sm:inline">Limpar</span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                        <AlertDialogDescription>
                          Tem certeza que deseja limpar todas as mensagens? Esta ação não pode ser desfeita.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleClearChat}>Confirmar</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-3 lg:p-6 space-y-3 lg:space-y-4">
              {messages.length === 0 ? (
                <div className="text-center py-12 lg:py-16 animate-fade-in">
                  <div className="w-16 h-16 lg:w-20 lg:h-20 mx-auto mb-4 lg:mb-6 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                    <Mail className="h-8 w-8 lg:h-10 lg:w-10 text-muted-foreground opacity-50" />
                  </div>
                  <p className="text-lg lg:text-xl font-medium text-muted-foreground mb-2">Nenhuma mensagem ainda</p>
                  <p className="text-xs lg:text-sm text-muted-foreground px-4">Envie sua primeira mensagem para iniciar uma conversa</p>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const msgRole = msg.user_roles?.[0]?.role || "";
                  const isFromMe = msgRole === currentUserRole;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isFromMe ? "justify-end" : "justify-start"} animate-fade-in`}
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <div className={`max-w-[85%] sm:max-w-[75%] lg:max-w-[70%] ${isFromMe ? "items-end" : "items-start"} flex flex-col gap-1`}>
                        <div className="flex items-center gap-2 px-2">
                          <span className="text-xs font-semibold text-muted-foreground">
                            {isFromMe ? "Você" : msg.profiles?.full_name}
                          </span>
                          <Badge variant="outline" className="text-[10px] lg:text-xs py-0 h-5">
                            {getRoleDisplay(msgRole)}
                          </Badge>
                        </div>
                        <div
                          onClick={() => !isFromMe && handleReply(msg)}
                          className={`rounded-2xl p-3 lg:p-4 ${
                            isFromMe
                              ? "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground"
                              : "bg-muted border cursor-pointer hover:shadow-md"
                          } shadow-md transition-all duration-200 group relative`}
                        >
                          {!isFromMe && (
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Reply className="h-3.5 w-3.5 lg:h-4 lg:w-4 text-muted-foreground" />
                            </div>
                          )}
                          <p className={`font-semibold mb-1 text-sm lg:text-base ${isFromMe ? "text-primary-foreground" : "text-foreground"}`}>
                            {msg.subject}
                          </p>
                          <p className={`text-xs lg:text-sm break-words ${isFromMe ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                            {msg.message}
                          </p>
                          <p className={`text-[10px] lg:text-xs mt-2 ${isFromMe ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                            {format(new Date(msg.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </CardContent>
          </Card>
        </div>

        {/* Formulário de Nova Mensagem */}
        <div className="lg:h-full">
          <Card className="rounded-2xl lg:rounded-3xl shadow-lg lg:shadow-xl border-0 bg-gradient-to-br from-card to-card/50">
            <CardHeader className="border-b bg-gradient-to-r from-secondary/10 to-primary/10 py-3 lg:py-4">
              <CardTitle className="flex items-center gap-2 lg:gap-3 text-base lg:text-lg">
                <div className="p-1.5 lg:p-2 rounded-lg lg:rounded-xl bg-secondary/20">
                  <Send className="h-3.5 w-3.5 lg:h-4 lg:w-4 text-secondary" />
                </div>
                Nova Mensagem
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 lg:pt-6 space-y-3 lg:space-y-4">
              {replyingTo && (
                <div className="bg-muted/50 rounded-xl p-3 border border-primary/20 relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-1 right-1 h-6 w-6 p-0"
                    onClick={() => {
                      setReplyingTo(null);
                      setNewMessage({ ...newMessage, subject: "" });
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                  <div className="flex items-center gap-2 mb-1">
                    <Reply className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-semibold text-primary">Respondendo</span>
                  </div>
                  <p className="text-xs font-medium truncate">{replyingTo.subject}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{replyingTo.message}</p>
                </div>
              )}
              <div>
                <Label className="text-xs lg:text-sm font-semibold mb-2 flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  Para (Setor) *
                </Label>
                <Select 
                  value={newMessage.to_role} 
                  onValueChange={(value: any) => setNewMessage({ ...newMessage, to_role: value })}
                  disabled={!!replyingTo}
                >
                  <SelectTrigger className="rounded-xl border-2 hover:border-primary/50 transition-colors h-9 lg:h-10 text-xs lg:text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recepcionista">Recepção</SelectItem>
                    <SelectItem value="medicacao">Medicação</SelectItem>
                    <SelectItem value="doutor">Doutor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs lg:text-sm font-semibold mb-2">Assunto *</Label>
                <Input
                  placeholder="Digite o assunto..."
                  value={newMessage.subject}
                  onChange={(e) => setNewMessage({ ...newMessage, subject: e.target.value })}
                  className="rounded-xl border-2 hover:border-primary/50 transition-colors h-9 lg:h-10 text-xs lg:text-sm"
                />
              </div>
              <div>
                <Label className="text-xs lg:text-sm font-semibold mb-2">Mensagem *</Label>
                <Textarea
                  placeholder="Digite sua mensagem..."
                  value={newMessage.message}
                  onChange={(e) => setNewMessage({ ...newMessage, message: e.target.value })}
                  className="rounded-xl min-h-[120px] lg:min-h-[150px] border-2 hover:border-primary/50 transition-colors resize-none text-xs lg:text-sm"
                />
              </div>
              <Button
                onClick={sendMessage}
                disabled={!newMessage.subject.trim() || !newMessage.message.trim()}
                className="w-full bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 rounded-xl h-10 lg:h-12 font-semibold shadow-lg hover:shadow-xl transition-all hover:scale-105 text-xs lg:text-sm"
              >
                <Send className="h-3.5 w-3.5 lg:h-4 lg:w-4 mr-2" />
                Enviar Mensagem
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Chat;
